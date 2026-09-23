import pytest
from fastapi.testclient import TestClient
from backend.app.config import Settings
from backend.app.main import create_app
from backend.app.schemas import AIOutput

@pytest.fixture
def plan():
    return {"profile": {"income":55000,"living":10000,"commitments":16000,"mobility":4500,"wellbeing":2500,"reserve":4000},
            "goals":[{"id":"trip","name":"Japan trip","category":"Travel","target":180000,"saved":63000,"months":18,"priority":2,"annualRate":3,"extras":0},
                     {"id":"car","name":"Electric car","category":"Vehicle","target":650000,"saved":195000,"months":36,"priority":3,"annualRate":2,"extras":35000},
                     {"id":"course","name":"Next chapter","category":"Education","target":95000,"saved":57000,"months":12,"priority":1,"annualRate":3,"extras":5000}]}

class FakeGateway:
    def __init__(self):
        self.context = None
        self.output = AIOutput.model_validate({"message":"Your available capacity is [[capacity]]. Review the proposed change before applying it.",
                "scenarios":[{"title":"A little more room","rationale":"Consider a smaller daily living budget.",
                              "changes":[{"goal_id":None,"field":"living","value":9000}],"constraints":[]}]})
    async def generate(self, context):
        self.context = context
        return self.output

@pytest.fixture
def app(tmp_path):
    gateway = FakeGateway()
    settings = Settings(_env_file=None, database_url="sqlite:///" + (tmp_path/"test.db").as_posix(),
                        gemini_api_key="test-key-not-real", chat_per_minute=5)
    return create_app(settings,gateway)

@pytest.fixture
def client(app):
    with TestClient(app) as client:
        yield client

@pytest.fixture
def access(client,plan):
    r=client.post("/api/workspaces",json={"plan":plan})
    assert r.status_code==201,r.text
    return {"Authorization":"Bearer "+r.json()["token"]}


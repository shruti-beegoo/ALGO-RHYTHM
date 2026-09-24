from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session

from ..chamber_schemas import ChamberAnalysis
from ..services.chamber import (
    ChamberConfigurationError,
    ChamberDatabaseError,
    ChamberDataError,
    ChamberProviderError,
    process_monthly_chamber,
)


def register_chamber(app, db, workspace):
    @app.post("/api/chamber/analyze", response_model=ChamberAnalysis)
    async def analyze(ws=Depends(workspace), session: Session = Depends(db)):
        processor = getattr(app.state, "chamber_processor", process_monthly_chamber)
        try:
            return await processor(ws.id, session)
        except ChamberConfigurationError as exc:
            raise HTTPException(503, str(exc)) from None
        except ChamberDataError as exc:
            raise HTTPException(404, str(exc)) from None
        except ChamberDatabaseError as exc:
            raise HTTPException(503, str(exc)) from None
        except ChamberProviderError as exc:
            raise HTTPException(502, str(exc)) from None

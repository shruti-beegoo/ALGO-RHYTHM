import { useEffect } from "react";
import { CoachView, useCoach } from "../Coach";
import { SectionTitle } from "../ui";
export default function Chamber() {
  const coach = useCoach();
  useEffect(() => {
    coach.close();
  }, []);
  return (
    <>
      <SectionTitle
        eyebrow="YOUR PLAN, UNDERSTOOD"
        title="A little clarity goes a long way"
        description="Talk through your goals or bring five spending perspectives into one monthly analysis."
      />
      <CoachView embedded />
    </>
  );
}

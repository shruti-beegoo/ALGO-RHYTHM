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
        eyebrow="YOUR MONEY, UNDERSTOOD"
        title="A little clarity goes a long way"
        description="Learn about money, talk through everyday decisions, or explore your own financial plan."
      />
      <CoachView embedded />
    </>
  );
}

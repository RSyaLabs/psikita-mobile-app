import { useMemo } from "react";
import type { TriageQuestion } from "@/components/patient/triage";
import type { usePsychometricForm } from "@/hooks/useApiQueries";

export function useTriageQuestions(phq9Form: ReturnType<typeof usePsychometricForm>["data"]) {
  const activeQuestions = useMemo<TriageQuestion[]>(() => {
    if (phq9Form?.questions && phq9Form.questions.length > 0) {
      return [...phq9Form.questions]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((q, idx) => ({
          id: q.id,
          number: idx + 1,
          title: q.questionText,
          shortTitle: q.questionText,
        }));
    }
    return [];
  }, [phq9Form]);

  const optionScale = useMemo(() => {
    const serverOpts = phq9Form?.questions?.[0]?.options;
    if (serverOpts && serverOpts.length > 0) {
      return [...serverOpts].sort((a, b) => a.value - b.value);
    }
    return [];
  }, [phq9Form]);

  const optionLabels = useMemo(() => optionScale.map((o) => o.label), [optionScale]);

  return { activeQuestions, optionScale, optionLabels };
}

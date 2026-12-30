"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { AlertCircle, CheckCircle2, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";

export type ReplySaveResult = { ok: true; unsure: boolean } | { ok: false; error: string };

type QuestionReplyFormProps = {
  questionId: string;
  questionText: string;
  replyCount: number;
  onSave: (questionId: string, answer: string, unsure: boolean) => ReplySaveResult;
};

const MAX_ANSWER_LENGTH = 2000;
// applyReply ignores empty answers, so an unsure reply with a blank box uses this label.
const UNSURE_FALLBACK_ANSWER = "Client is unsure";

export function QuestionReplyForm({ questionId, questionText, replyCount, onSave }: QuestionReplyFormProps) {
  const [answer, setAnswer] = useState("");
  const [unsure, setUnsure] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const inputId = `client-answer-${questionId}`;
  const checkboxId = `client-unsure-${questionId}`;
  const errorId = `${inputId}-error`;
  const feedbackId = `${inputId}-feedback`;

  const submit = () => {
    const trimmed = answer.trim();
    if (!trimmed && !unsure) {
      setError('Enter the client\'s answer, or check "Client is unsure" before saving.');
      setFeedback(null);
      return;
    }
    if (trimmed.length > MAX_ANSWER_LENGTH) {
      setError(`Keep the client's answer under ${MAX_ANSWER_LENGTH} characters.`);
      setFeedback(null);
      return;
    }

    const result = onSave(questionId, trimmed || UNSURE_FALLBACK_ANSWER, unsure);
    if (!result.ok) {
      setError(result.error);
      setFeedback(null);
      return;
    }

    setAnswer("");
    setUnsure(false);
    setError(null);
    setFeedback(
      result.unsure
        ? "Reply saved — recorded as unsure. No change to the item."
        : "Reply saved — item updated with the client's answer.",
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      onClick={(event) => event.stopPropagation()}
      noValidate
      aria-label={`Reply to question: ${questionText}`}
      className="mt-3 flex flex-col gap-2.5 border-t border-border/70 pt-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-medium text-foreground">
          Client answer
        </label>
        <span className="text-[11px] text-muted-foreground">
          {replyCount === 0 ? "No replies yet" : `${replyCount} ${replyCount === 1 ? "reply" : "replies"} saved`}
        </span>
      </div>

      <Textarea
        id={inputId}
        value={answer}
        maxLength={MAX_ANSWER_LENGTH}
        onChange={(event) => {
          setAnswer(event.target.value);
          if (error) setError(null);
          if (feedback) setFeedback(null);
        }}
        onKeyDown={handleKeyDown}
        placeholder={"Type the client's answer, or check \"Client is unsure\"…"}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : feedback ? feedbackId : undefined}
        className="min-h-[88px] bg-background/60"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={checkboxId}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-1 text-xs font-medium text-foreground sm:min-h-8"
        >
          <Checkbox
            id={checkboxId}
            checked={unsure}
            onChange={(event) => {
              setUnsure(event.target.checked);
              if (error) setError(null);
              if (feedback) setFeedback(null);
            }}
          />
          Client is unsure
        </label>

        <Button type="submit" size="sm" className="min-h-11 gap-1.5 rounded-full px-4 sm:min-h-8">
          <Save className="size-3.5" aria-hidden="true" />
          Save reply
        </Button>
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="flex items-start gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}

      {feedback && !error && (
        <p
          id={feedbackId}
          role="status"
          aria-live="polite"
          className="flex items-start gap-1.5 rounded-lg border border-border bg-muted/60 px-3 py-2 text-xs leading-relaxed text-foreground"
        >
          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span>{feedback}</span>
        </p>
      )}
    </form>
  );
}

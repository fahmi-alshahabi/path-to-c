import { useEffect, useRef, useState } from "preact/hooks";
import { SUPPORT_URL } from "../../site-config";
import { type FeedbackAnswer, sendFeedback } from "../visit";

const ISSUES_URL = "https://github.com/fahmi-alshahabi/path-to-c/issues/new";

/**
 * "Was this plan useful?" with Yes and No, counted anonymously as daily totals (ADR-013),
 * then the optional Ko-fi tip. After a No, a way to say what was wrong replaces the tip.
 */
export function Feedback({ example }: { example: boolean }) {
  const [answer, setAnswer] = useState<FeedbackAnswer | null>(null);
  const reply = useRef<HTMLParagraphElement>(null);

  // The buttons go once one is pressed, so move focus to the reply rather than lose it.
  useEffect(() => {
    if (answer) reply.current?.focus();
  }, [answer]);

  const choose = (value: FeedbackAnswer) => {
    setAnswer(value);
    sendFeedback(value, example);
  };

  return (
    <section class="card card--flat no-print" aria-labelledby="feedback-title">
      <h2 id="feedback-title">Was this plan useful?</h2>
      {answer === null ? (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset would add a second, visible legend.
        <div class="row mt-2" role="group" aria-labelledby="feedback-title">
          <button class="button button--secondary" type="button" onClick={() => choose("yes")}>
            Yes
          </button>
          <button class="button button--secondary" type="button" onClick={() => choose("no")}>
            No
          </button>
        </div>
      ) : (
        <p class="mt-1" ref={reply} tabIndex={-1}>
          {answer === "yes" ? (
            "Thank you, that's good to hear."
          ) : (
            <>
              Thank you for saying. If something was wrong or missing, you can{" "}
              <a href={ISSUES_URL} rel="noopener">
                tell us on GitHub
              </a>{" "}
              (you'll need a free account).
            </>
          )}
        </p>
      )}
      {SUPPORT_URL && answer !== "no" ? (
        <>
          <p class="mt-2">
            Path to C is free and independent, with no adverts, sign-ups or installer commissions.
            If it saved you time or money, you can say thanks with a one-off tip.
          </p>
          <a
            class="button button--secondary mt-2"
            href={SUPPORT_URL}
            rel="noopener noreferrer"
            target="_blank"
          >
            Support Path to C on Ko-fi
            <span class="visually-hidden"> (opens in a new tab)</span>
          </a>
        </>
      ) : null}
    </section>
  );
}

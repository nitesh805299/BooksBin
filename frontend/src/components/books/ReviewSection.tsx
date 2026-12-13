"use client";

/**
 * Reviews: approved reviews ki list + signed-in customer ke liye review form.
 * Naya review pehle moderation mein jaata hai — form yeh saaf batata hai.
 */
import { useEffect, useState } from "react";
import { useStore } from "@/components/providers/StoreProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/Field";
import { api, errorMessage } from "@/services/api";
import type { MyReview, Review } from "@/types/api";
import { cn } from "@/utils/cn";
import { formatDate } from "@/utils/format";
import { Stars } from "./Price";

export function ReviewSection({ bookId, title, reviews, rating }: { bookId: string; title: string; reviews: Review[]; rating: { average: number | null; count: number } }) {
  const { user, requireSignIn } = useStore();
  const toast = useToast();
  const [mine, setMine] = useState<MyReview | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    api
      .get<MyReview | null>(`/books/${bookId}/reviews/mine`)
      .then((review) => {
        setMine(review);
        if (review) {
          setStars(review.rating);
          setText(review.reviewText ?? "");
        }
      })
      .catch(() => undefined);
  }, [bookId, user]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (stars === 0) {
      toast("Choose a star rating first.", "error");
      return;
    }
    setSaving(true);
    try {
      const saved = await api.post<MyReview>(`/books/${bookId}/reviews`, { rating: stars, reviewText: text });
      setMine(saved);
      setFormOpen(false);
      toast("Thanks. Your review will appear once it has been checked.");
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="reviews" className="mx-auto max-w-[1240px] scroll-mt-28 px-5 pt-20" aria-labelledby="reviews-title">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[18rem_1fr] lg:gap-20">
        <div>
          <h2 id="reviews-title" className="text-[clamp(1.7rem,3vw,2.2rem)]">
            Reader reviews
          </h2>
          {rating.count > 0 && rating.average !== null ? (
            <p className="mt-3 flex items-center gap-3 text-sage">
              <span className="font-serif text-4xl text-pine">{rating.average.toFixed(1)}</span>
              <span>
                <Stars value={rating.average} />
                <span className="block text-sm">{rating.count} {rating.count === 1 ? "review" : "reviews"}</span>
              </span>
            </p>
          ) : (
            <p className="mt-3 text-sage">No reviews yet.</p>
          )}

          {mine && !formOpen ? (
            <div className="mt-6 rounded-xl bg-linen/70 p-4 text-sm">
              <p className="font-medium text-pine">Your review</p>
              <Stars value={mine.rating} className="mt-1" />
              <p className="mt-1 text-sage">{mine.status === "PENDING" ? "Waiting to be checked before it is shown." : mine.status === "APPROVED" ? "Published." : "Not published."}</p>
              <button type="button" onClick={() => setFormOpen(true)} className="mt-2 font-semibold text-pine underline underline-offset-4">
                Edit your review
              </button>
            </div>
          ) : (
            !formOpen && (
              <Button variant="secondary" className="mt-6" onClick={() => requireSignIn("Sign in to review this book.") && setFormOpen(true)}>
                Write a review
              </Button>
            )
          )}

          {formOpen && (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-pine">Your rating</legend>
                <div className="flex gap-1" role="radiogroup" aria-label={`Rate ${title}`}>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={stars === value}
                      aria-label={`${value} star${value > 1 ? "s" : ""}`}
                      onClick={() => setStars(value)}
                      className={cn("text-3xl leading-none transition-transform hover:scale-110", value <= stars ? "text-moss" : "text-linen-deep")}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </fieldset>
              <TextAreaField label="Your review (optional)" value={text} onChange={(event) => setText(event.target.value)} maxLength={2000} placeholder="What stayed with you?" />
              <div className="flex gap-2">
                <Button type="submit" loading={saving}>
                  Submit review
                </Button>
                <Button variant="ghost" onClick={() => setFormOpen(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>

        <div>
          {reviews.length === 0 ? (
            <p className="max-w-md text-sage">Be the first to tell other readers what you thought of {title}.</p>
          ) : (
            <ul className="divide-y divide-rule border-t border-rule">
              {reviews.map((review) => (
                <li key={review.id} className="py-6">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <Stars value={review.rating} />
                    <span className="font-semibold text-pine">{review.reviewerName}</span>
                    {review.verifiedPurchase && <span className="rounded-full bg-success-soft px-2 py-0.5 text-[0.72rem] font-medium text-success">Verified purchase</span>}
                    <span className="text-sage">{formatDate(review.createdAt)}</span>
                  </div>
                  {review.reviewText && <p className="mt-3 max-w-[64ch] font-serif text-[1.05rem] leading-relaxed text-ink/90">{review.reviewText}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

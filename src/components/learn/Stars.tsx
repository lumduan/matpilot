/** Up to three stars, filled for `count` of them. */
export function Stars({ count, label }: { count: number; label: string }) {
  return (
    <span
      className="learn-stars"
      role="img"
      aria-label={`${count} of 3 stars, ${label}`}
      data-stars={count}
    >
      {[1, 2, 3].map((star) => (
        <span
          key={star}
          aria-hidden="true"
          className={star <= count ? 'learn-star-on' : 'learn-star-off'}
        >
          ★
        </span>
      ))}
    </span>
  );
}

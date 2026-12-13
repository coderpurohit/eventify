export default function EventCardSkeleton() {
  return (
    <div className="card overflow-hidden" aria-hidden>
      <div className="skeleton aspect-[16/10] w-full rounded-none" />
      <div className="space-y-3 p-4">
        <div className="skeleton h-5 w-4/5" />
        <div className="skeleton h-4 w-3/5" />
        <div className="skeleton h-4 w-2/5" />
        <div className="skeleton h-4 w-1/2" />
        <div className="grid grid-cols-2 gap-2 pt-3">
          <div className="skeleton h-8" />
          <div className="skeleton h-8" />
        </div>
      </div>
    </div>
  );
}

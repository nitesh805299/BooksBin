import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";

export default function BookNotFound() {
  return (
    <div className="px-5 py-12">
      <EmptyState title="We could not find this book" action={<ButtonLink href="/shop">Browse the shop</ButtonLink>}>
        It may have been removed from the catalogue, or the link may be wrong.
      </EmptyState>
    </div>
  );
}

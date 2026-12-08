import { twJoin } from "tailwind-merge"
import { shortTitle } from "../../text/titles"

type Props = {
  slug: string
  title?: string
  highlighted: boolean
  selected?: boolean
  muted?: boolean
}

export const TitleLabel = ({
  slug,
  title,
  highlighted,
  selected = false,
  muted = false,
}: Props) => {
  return (
    <div className={twJoin("p-1.5", muted && !highlighted && "text-gray-500")}>
      <div className={twJoin(selected && "flex items-center gap-1.5 font-semibold text-white")}>
        {shortTitle(slug)}
        {selected && <span className="size-2 shrink-0 rounded-full bg-yellow-400" aria-hidden />}
      </div>
      {title && !muted && (
        <div
          className={twJoin(
            "mt-1 line-clamp-2 w-max max-w-52 text-xs leading-4 wrap-break-word whitespace-normal transition-colors",
            selected ? "text-gray-300" : highlighted ? "text-gray-700" : "text-gray-500",
          )}
        >
          {title}
        </div>
      )}
    </div>
  )
}

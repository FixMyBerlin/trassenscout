export const OpenTaskCount = ({ count }: { count: number }) => (
  <span className={count ? "text-orange-800" : "text-gray-500"}>
    {count} {count === 1 ? "Aufgabe" : "Aufgaben"}
  </span>
)

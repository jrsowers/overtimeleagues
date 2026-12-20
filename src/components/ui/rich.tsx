import { spans } from '@/lib/recap/rich'
export const Rich = ({ text }: { text: string }) =>
  spans(text).map((s, i) =>
    s.bold ? <strong key={i}>{s.text}</strong> : s.italic ? <em key={i}>{s.text}</em> : s.text,
  )

export function EmphasizedText({ text }: { text: string }) {
  return <>{text.split('**').map((phrase, index) =>
    index % 2 === 1 ? <strong key={index} className="font-semibold text-slate-950">{phrase}</strong> : phrase
  )}</>;
}

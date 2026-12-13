export default function Painel({ titulo, vazio }) {
  return (
    <section className="painel">
      <h2>{titulo}</h2>
      <p>{vazio}</p>
    </section>
  )
}

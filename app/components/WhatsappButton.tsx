import { FaWhatsapp } from "react-icons/fa";
import { urlWhatsapp } from "./catalogo";

export default function WhatsappButton() {
  return (
    <a
      href={urlWhatsapp("Hola, quiero información sobre los conejos disponibles.")}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 transition-transform hover:scale-105 hover:bg-emerald-600"
      aria-label="Contactar por WhatsApp"
    >
      <FaWhatsapp size={30} />
    </a>
  );
}

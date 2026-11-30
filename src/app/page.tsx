import { CallPill } from "@/components/call-pill";
import { Close } from "@/components/close";
import { DemoProvider } from "@/components/demo";
import { Reveals } from "@/components/reveals";
import { Board, Deal, Footer, Nav, Questions, Record, Rules, Try, Workers } from "@/components/sections";
import { Story } from "@/components/story";

/**
 * The page opens on the headline, whose yellow bubble grows into a short drawn story about why this exists.
 * After it the page reads top to bottom as one phone call: the request, five phones ringing, the deal, and what is left afterwards.
 */
export default function Home() {
  return (
    <DemoProvider>
      <div className="site" id="top">
        <main>
          <Story nav={<Nav />} />
          <Try />
          <Board />
          <Deal />
          <Record />
          <Workers />
          <Rules />
          <Questions />
          <Close />
        </main>
        <Footer />
      </div>
      <CallPill />
      <Reveals />
    </DemoProvider>
  );
}

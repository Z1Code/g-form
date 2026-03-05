import SmoothScroll from "@/components/SmoothScroll";
import Navigation from "@/components/Navigation";
import Hero from "@/components/Hero";
import Scene3D from "@/components/Scene3D";
import Services from "@/components/Services";
import Contact from "@/components/Contact";

export default function Home() {
  return (
    <SmoothScroll>
      <Navigation />
      <main>
        <Hero />
        <Scene3D />
        <Services />
        <Contact />
      </main>
    </SmoothScroll>
  );
}

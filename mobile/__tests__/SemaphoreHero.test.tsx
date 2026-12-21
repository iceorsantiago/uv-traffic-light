import { render, screen } from "@testing-library/react-native";
import SemaphoreHero from "../src/components/SemaphoreHero";

describe("SemaphoreHero: colour is never the only signal", () => {
  it.each([
    [1.2, "VERDE", "Bajo"],
    [5, "AMARILLO", "Moderado"],
    [6.5, "ROJO", "Alto"],
    [9.7, "ROJO", "Muy alto"],
    [14.2, "ROJO", "Extremo"],
  ])("UV %s shows the number, the word %s and the WHO level %s", async (uvi, word, level) => {
    await render(<SemaphoreHero uvi={uvi} />);
    expect(screen.getByText(uvi.toFixed(1))).toBeTruthy();
    expect(screen.getByText(word)).toBeTruthy();
    expect(screen.getByText(level)).toBeTruthy();
  });

  it("exposes one spoken label with the number, the colour word and the level", async () => {
    await render(<SemaphoreHero uvi={9.7} />);
    const label = screen.getByLabelText(/Índice UV 9\.7\. Semáforo ROJO\. Nivel Muy alto/);
    expect(label).toBeTruthy();
  });
});

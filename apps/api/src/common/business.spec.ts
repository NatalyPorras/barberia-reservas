import { webOrigins } from "./business.js";

describe("webOrigins", () => {
  it("separa por coma y quita espacios y la barra final", () => {
    expect(
      webOrigins(" https://filo.vercel.app/ , http://localhost:3000"),
    ).toEqual(["https://filo.vercel.app", "http://localhost:3000"]);
  });

  it("usa localhost:3000 si no hay valor", () => {
    expect(webOrigins()).toEqual(["http://localhost:3000"]);
  });
});

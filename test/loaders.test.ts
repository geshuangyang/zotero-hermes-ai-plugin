import { assert } from "chai";
import { config } from "../package.json";
import { getKatexBundleUrl } from "../src/utils/mathLoader";
import { getMermaidBundleUrl } from "../src/utils/mermaidLoader";

describe("loader bundle URLs", function () {
  it("builds KaTeX chrome URL from package config", function () {
    assert.equal(
      getKatexBundleUrl(),
      `chrome://${config.addonRef}/content/scripts/${config.addonRef}-katex.js`,
    );
  });

  it("builds Mermaid chrome URL from package config", function () {
    assert.equal(
      getMermaidBundleUrl(),
      `chrome://${config.addonRef}/content/scripts/${config.addonRef}-mermaid.js`,
    );
  });
});

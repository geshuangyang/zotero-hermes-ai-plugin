import { assert } from "chai";
import { config } from "../package.json";
import {
  getBundleLoadTarget,
  loadChromeSubScript,
} from "../src/utils/bundleLoader";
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

describe("loader subscript sandbox", function () {
  it("injects console and Zotero onto bundle load target", function () {
    const target = getBundleLoadTarget();
    assert.property(target, "console");
    assert.property(target, "Zotero");
    assert.property(target, "Services");
  });

  it("exports loadChromeSubScript", function () {
    assert.isFunction(loadChromeSubScript);
  });
});

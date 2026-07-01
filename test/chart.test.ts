import { assert } from "chai";
import { parseChartSpec } from "../src/utils/chartSvg";

describe("parseChartSpec", function () {
  it("parses a valid bar chart", function () {
    const spec = parseChartSpec(
      JSON.stringify({
        type: "bar",
        title: "对比",
        labels: ["A", "B"],
        values: [0.8, 0.9],
      }),
    );
    assert.isNotNull(spec);
    assert.equal(spec!.type, "bar");
    assert.equal(spec!.title, "对比");
    assert.deepEqual(spec!.labels, ["A", "B"]);
    assert.deepEqual(spec!.values, [0.8, 0.9]);
  });

  it("rejects mismatched labels and values", function () {
    const spec = parseChartSpec(
      JSON.stringify({ type: "line", labels: ["A"], values: [1, 2] }),
    );
    assert.isNull(spec);
  });

  it("rejects invalid JSON", function () {
    assert.isNull(parseChartSpec("{bad"));
  });
});

import { assert } from "chai";
import { slimBridgeQuery } from "../src/modules/querySlim";

describe("slimBridgeQuery", function () {
  it("truncates abstract and annotations", function () {
    const slimmed = slimBridgeQuery({
      paper: {
        title: "T",
        authors: "",
        year: "",
        abstract: "a".repeat(2000),
        key: "k",
        libraryID: 1,
        url: "",
      },
      question: "q",
      annotations: Array.from({ length: 30 }, (_, i) => ({
        type: "highlight",
        text: "x".repeat(600),
        color: "",
      })),
    });
    assert.equal(slimmed.paper.abstract.length, 1503);
    assert.lengthOf(slimmed.annotations!, 20);
    assert.equal(slimmed.annotations![0].text.length, 503);
  });
});

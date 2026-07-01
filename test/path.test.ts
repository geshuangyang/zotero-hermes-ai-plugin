import { assert } from "chai";
import { expandHomePath, joinPath } from "../src/utils/path";

describe("expandHomePath", function () {
  it("expands ~/ paths", function () {
    assert.equal(
      expandHomePath("~/.hermes/zotero-bridge", "/Users/test"),
      "/Users/test/.hermes/zotero-bridge",
    );
  });

  it("returns absolute paths unchanged", function () {
    assert.equal(
      expandHomePath("/tmp/bridge", "/Users/test"),
      "/tmp/bridge",
    );
  });

  it("uses default bridge dir for empty input", function () {
    assert.equal(
      expandHomePath("", "/Users/test"),
      "/Users/test/.hermes/zotero-bridge",
    );
  });
});

describe("joinPath", function () {
  it("joins path segments with fallback", function () {
    assert.equal(
      joinPath("/Users/test/.hermes", "incoming"),
      "/Users/test/.hermes/incoming",
    );
  });
});

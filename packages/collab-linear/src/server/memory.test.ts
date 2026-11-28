import { describe } from "vitest";
import { linearStoreContract } from "../testing/store-contract";
import { MemoryLinearStore } from "./memory";

describe("memory route C storage", () => {
  linearStoreContract(async (initial) => new MemoryLinearStore(initial));
});

import "../src/global.ts";
import { log } from "./_log.ts";

// No import needed: `debuggy` is a global here.
const value = debuggy("[GLOBAL] demo")(42);
log(value);

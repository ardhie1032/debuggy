import "../src/global.ts";

// No import needed: `debuggy` is a global here.
const value = debuggy("[GLOBAL] demo")(42);
console.log(value);

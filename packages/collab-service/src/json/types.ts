/** Plain JSON value: finite numbers, strings, booleans, null, arrays and string-keyed objects. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

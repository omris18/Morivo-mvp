// The app and the server must compute the same store account token for a user, or every
// purchase would be refused as "another account's".
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {storeAccountToken} from "../lib/storeAccount.js";
const require=createRequire(import.meta.url);
const Module=require("node:module"),orig=Module._load;
Module._load=function(req){if(req==="firebase-functions/v2/https")return {onCall:(o,f)=>f,HttpsError:Error};return orig.apply(this,arguments)};
const {accountToken}=require("../functions/storePurchases.js");
for(const uid of ["owner","AbC123xyz","uid-with-ünicode"])assert.equal(await storeAccountToken(uid),accountToken(uid));
console.log("storeAccount: the app and the server agree on the store account token");

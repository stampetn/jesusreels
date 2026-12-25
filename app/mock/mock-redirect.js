/* TA-30: mock-v3 is now the main app. Old /app/mock/ links open /app/ (query + hash kept). Build 1225g: external file so script-src needs no unsafe-inline. */
(function(){ var q = location.search.replace(/([?&])v=mock\d+(&|$)/, "$1").replace(/[?&]$/, ""); location.replace("../" + q + location.hash); })();

// Guard against accidentally pasting a pass, local build link or package
// into the help form. Run before transmission and again on the server.
// A description of a problem or a short validation message is still useful.
export function privateBuildText(text){
  return /(?:br[wr]_[a-z0-9+/_-]{8}|(?:#|%23)(?:br-(?:preview|import|kit)-|kit1-)|[?&](?:draft|editKey|resumeToken)=[a-z0-9-]{12}|-----BEGIN [^\n]*PRIVATE KEY)/i.test(text)||
    /"[a-z_]*(?:secret|token|sender|signature|reader|writer|privatekey)"\s*:/i.test(text)||
    /"(?:format|selection|basis|navigation)"\s*:\s*(?:"(?:base-reality\.|[a-f0-9]{32}\.)|\{\s*"(?:city|schema|kind|source)")/i.test(text)||
    /[a-z0-9+/_-]{160}/i.test(text)
}

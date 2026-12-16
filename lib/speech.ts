type SpeechResult = { 0: { transcript: string } };

// SpeechRecognition sends the complete results list again as it grows.
// Rebuild this recording's text instead of appending the whole list each time.
export function combineSpeechResults(
  beforeRecording: string,
  results: ArrayLike<SpeechResult>,
) {
  const spoken = Array.from(results)
    .map((result) => result[0]?.transcript.trim())
    .filter(Boolean)
    .join(" ");
  return [beforeRecording.trim(), spoken].filter(Boolean).join(" ");
}

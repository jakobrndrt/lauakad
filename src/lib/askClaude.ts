/** Opens a new Claude chat with the question already typed in. */
const claudeLink = (question: string) => `https://claude.ai/new?q=${encodeURIComponent(question)}`;

export const gameQuestionLinks = (game: string) => ({
  rules: claudeLink(`Millised on reeglid lauamängus ${game}? Selgita lihtsalt.`),
  strategy: claudeLink(`Millised on head strateegiad võitmiseks lauamängus ${game}?`),
  scoring: claudeLink(`Kuidas töötab punktide kogumine lauamängus ${game}?`),
});

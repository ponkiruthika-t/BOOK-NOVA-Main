/**
 * Generates and downloads a readable plain-text edition file for offline reading.
 */
export function downloadBookEdition(book) {
  if (!book) return;
  const chapters = book.chapters || [
    { title: 'Chapter 1 · Opening', paragraphs: book.excerpt || [] },
  ];
  try {
    const content = [
      book.title,
      `By ${book.author}`,
      `${book.publisher || 'BookNova Press'} · ISBN ${book.isbn || '978-81-94820-00-0'}`,
      '',
      book.description || '',
      '',
      ...chapters.flatMap((ch) => [ch.title, '', ...(ch.paragraphs || []), '']),
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${book.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch {
    // Graceful fallback if download is blocked
  }
}

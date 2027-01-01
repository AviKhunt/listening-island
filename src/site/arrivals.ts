/** Tells whenever there is more than there was at the last look. What is there at the first look is not news. */
export function noticeMore(arrived: () => void): (count: number) => void {
  let before: number | null = null;
  return (count) => {
    const isMore = before !== null && count > before;
    // First of all, because whoever hears about it may look again at once.
    before = count;
    if (isMore) arrived();
  };
}

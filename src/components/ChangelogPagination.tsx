import { I18nProvider, Pagination } from "@sumup-oss/circuit-ui";

interface Props {
  currentPage: number;
  pageHrefs: string[];
}

export default function ChangelogPagination({ currentPage, pageHrefs }: Props) {
  return (
    <I18nProvider locale="en-US">
      <Pagination
        currentPage={currentPage}
        totalPages={pageHrefs.length}
        onChange={(page) => {
          if (page !== currentPage) window.location.assign(pageHrefs[page - 1]);
        }}
        label="Changelog pages"
        previousLabel="Previous page"
        nextLabel="Next page"
        pageLabel={(page) => `Go to page ${page}`}
        totalLabel={(total) => `of ${total}`}
      />
    </I18nProvider>
  );
}

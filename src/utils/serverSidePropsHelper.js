import { getApiContent } from "api-manage/getApiContent";
import { fetchPageMetadata } from "utils/fetchPageMetaData";
import fetchWithTimeoutRetry from "utils/fetchWithTimeoutRetry";
import { getPublicPageData } from "utils/publicPageCache";
import { setPrivateSsrCache } from "utils/ssrCache";

// Maintenance mode is only enforced when the admin has explicitly opted
// the react website into the maintenance window. The legacy check
// (`configData.maintenance_mode` alone) would also lock out the site
// during mobile-only or admin-only maintenance windows.
export const checkMaintenanceMode = (configData) => {
  const isMaintenanceMode =
    configData?.maintenance_mode_data?.maintenance_system_setup?.includes(
      "react_website"
    );
  return !!(isMaintenanceMode && configData?.maintenance_mode);
};

const fetchConfig = (language) => {
  const url = `${(process.env.NEXT_PUBLIC_BASE_URL || "").replace(
    /\/+$/,
    ""
  )}/api/v1/config`;
  const origin = process.env.NEXT_CLIENT_HOST_URL;
  return getPublicPageData(
    JSON.stringify([url, language, origin]),
    async () => {
      const response = await fetchWithTimeoutRetry(url, {
        timeoutMs: 3500,
        retries: 0,
        headers: {
          "X-software-id": 33571750,
          "X-server": "server",
          "X-localization": language,
          origin,
        },
      });
      if (!response.ok)
        throw new Error(`Configuration request failed (${response.status})`);
      return getApiContent(await response.json());
    }
  );
};

export const getCommonServerSideProps = async (
  context,
  pageName,
  pageId = null
) => {
  const { req, res } = context;
  setPrivateSsrCache(res);
  const language = req.cookies.languageSetting || "en";

  // Config and page metadata are independent documents — start both
  // requests in parallel instead of paying two sequential round-trips.
  const metadataPromise = fetchPageMetadata(pageName, pageId, language);
  const config = await fetchConfig(language);

  if (
    checkMaintenanceMode(config) &&
    context.resolvedUrl &&
    !context.resolvedUrl.startsWith("/maintainance")
  ) {
    return {
      redirect: {
        destination: "/maintainance",
        permanent: false,
      },
    };
  }

  const metaData = await metadataPromise;

  return {
    props: {
      configData: config,
      metaData: metaData,
    },
  };
};

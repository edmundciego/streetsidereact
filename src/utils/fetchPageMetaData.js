import { getPublicPageData } from "utils/publicPageCache";
import fetchWithTimeoutRetry from "utils/fetchWithTimeoutRetry";
export const fetchPageMetadata = async (
  pageName,
  id = null,
  language = "en"
) => {
  try {
    const url = id
      ? `${(process.env.NEXT_PUBLIC_BASE_URL || "").replace(
          /\/+$/,
          ""
        )}/api/v1/get-page-meta-data?page_name=${pageName}&id=${id}`
      : `${(process.env.NEXT_PUBLIC_BASE_URL || "").replace(
          /\/+$/,
          ""
        )}/api/v1/get-page-meta-data?page_name=${pageName}`;
    return await getPublicPageData(
      JSON.stringify([url, language, process.env.NEXT_CLIENT_HOST_URL]),
      async () => {
        const metaRes = await fetchWithTimeoutRetry(url, {
          timeoutMs: 2500,
          retries: 0,
          method: "GET",
          headers: {
            "X-software-id": 33571750,
            "X-server": "server",
            "X-localization": language,
            origin: process.env.NEXT_CLIENT_HOST_URL,
            "ngrok-skip-browser-warning": "true",
          },
        });

        if (metaRes.ok) {
          const data = await metaRes.json();
          return data;
        }

        return null;
      }
    );
  } catch (error) {
    console.error("Failed to fetch page metadata:", error);
    return null;
  }
};

export const processMetadata = (metaData, fallback = {}) => {
  return {
    title: metaData?.title || fallback.title || "",
    description: metaData?.description || fallback.description || "",
    image: metaData?.image_full_url || fallback.image || "",
    robotsMeta: metaData?.meta_data || null,
  };
};

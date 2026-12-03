import { checkMaintenanceMode } from "./serverSidePropsHelper";
import { setPrivateSsrCache } from "utils/ssrCache";
import { loadServerConfig } from "utils/serverConfigLoader";

/**
 * Shared SSR bootstrap for pages that need configuration, but not the landing
 * CMS document. Keeping this separate prevents non-home routes from paying
 * for `/react-landing-page` on every request.
 */
export const getServerSideProps = async (context) => {
  const { req, res } = context;
  setPrivateSsrCache(res);
  const language = req.cookies.languageSetting || "en";
  const { config: configData } = await loadServerConfig({
    language,
    origin: process.env.NEXT_CLIENT_HOST_URL,
  });

  if (!configData) {
    throw new Error("Unable to load site configuration for server-side props.");
  }

  if (checkMaintenanceMode(configData)) {
    return {
      redirect: {
        destination: "/maintainance",
        permanent: false,
      },
    };
  }

  return { props: { configData } };
};

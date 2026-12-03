import { LandingLayout } from "components/layout/LandingLayout";
import LandingPage from "../src/components/landing-page";
import CssBaseline from "@mui/material/CssBaseline";
import React, { useEffect } from "react";
import { useDispatch } from "react-redux";
import { setConfigData, setLandingPageData } from "redux/slices/configData";
import Router from "next/router";
import SEO from "../src/components/seo";
import useGetLandingPage from "../src/api-manage/hooks/react-query/useGetLandingPage";
import { RTL } from "components/rtl";
import { checkMaintenanceMode } from "../src/utils/serverSidePropsHelper";
import { getApiContent } from "../src/api-manage/getApiContent";
import fetchWithTimeoutRetry from "../src/utils/fetchWithTimeoutRetry";
import { loadServerConfig } from "../src/utils/serverConfigLoader";
import { appendServerTiming } from "../src/utils/serverTiming";
import { getOrCreateServerSessionUuid } from "helper-functions/sessionUuid";
import { setPrivateSsrCache } from "utils/ssrCache";

const Root = (props) => {
  const { configData, landingPageData } = props;
  const { data } = useGetLandingPage({ initialData: landingPageData });
  const displayLandingPageData = data ?? landingPageData;
  const dispatch = useDispatch();
  // getServerSideProps already fetched /api/v1/config and handed it to us as
  // `configData`. Refetching it client-side duplicated a 169-key payload on
  // every landing page load for data we already had, so seed redux from the
  // SSR props instead.
  useEffect(() => {
    dispatch(setLandingPageData(data));
    if (configData) {
      if (Array.isArray(configData) && configData.length === 0) {
        Router.push("/404");
      } else {
        dispatch(setConfigData(configData));
      }
    }
  }, [configData, data, dispatch]);
  let lanDirection = undefined;

  if (typeof window !== "undefined") {
    lanDirection = JSON.parse(localStorage.getItem("settings"));
  }

  return (
    <>
      <CssBaseline />
      {/* <DynamicFavicon configData={configData} /> */}
      <SEO
        image={landingPageData?.meta_image || configData?.fav_icon_full_url}
        businessName={configData?.business_name}
        configData={configData}
        title={landingPageData?.meta_title || configData?.business_name}
        description={
          landingPageData?.meta_description || configData?.meta_description
        }
      />
      {displayLandingPageData && (
        <LandingLayout configData={configData} landingPageData={displayLandingPageData}>
          <LandingPage configData={configData} landingPageData={displayLandingPageData} />
        </LandingLayout>
      )}
    </>
  );
};
export default Root;
export const getServerSideProps = async (context) => {
  const { req, res } = context;
  setPrivateSsrCache(res);
  const language = req.cookies.languageSetting;
  const uuid = getOrCreateServerSessionUuid(req, res);
  const startedAt = performance.now();
  const landingStartedAt = performance.now();
  const landingAbortController = new AbortController();
  const landingRequest = fetchWithTimeoutRetry(
    `${(process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "")}/api/v1/react-landing-page`,
    {
      method: "GET",
      timeoutMs: 3500,
      retries: 0,
      signal: landingAbortController.signal,
      headers: {
        "X-software-id": 33571750,
        "X-server": "server",
        "X-localization": language,
        origin: process.env.NEXT_CLIENT_HOST_URL,
        uuid,
      },
    },
  )
    .then((response) => ({
      response,
      durationMs: performance.now() - landingStartedAt,
    }))
    .catch(() => null);

  const configResult = await loadServerConfig({
    language,
    origin: process.env.NEXT_CLIENT_HOST_URL,
    moduleId: req.cookies?.selectedModuleId,
    zoneIds: req.cookies?.zoneid,
    uuid,
  });
  const config = configResult.config;
  appendServerTiming(res, "config", configResult.durationMs);
  if (!config) {
    landingAbortController.abort();
    return {
      redirect: { destination: "/500", permanent: false },
    };
  }

  if (checkMaintenanceMode(config)) {
    landingAbortController.abort();
    return {
      redirect: {
        destination: "/maintainance",
        permanent: false,
      },
    };
  }

  const landingPageSettled = await landingRequest;
  if (landingPageSettled) {
    appendServerTiming(res, "landing", landingPageSettled.durationMs);
  }

  let landingPageData = null;
  if (landingPageSettled?.response.ok) {
    try {
      landingPageData =
        getApiContent(await landingPageSettled.response.json()) ?? null;
    } catch {
      landingPageData = null;
    }
  }
  appendServerTiming(res, "ssr-data", performance.now() - startedAt);
  return {
    props: {
      configData: config,
      landingPageData: landingPageData,
    },
  };
};

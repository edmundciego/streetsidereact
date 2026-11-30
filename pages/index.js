import { getApiContent } from "../src/api-manage/getApiContent";
import { LandingLayout } from "components/layout/LandingLayout";
import LandingPage from "../src/components/landing-page";
import CssBaseline from "@mui/material/CssBaseline";
import React, { useEffect } from "react";
import { useDispatch } from "react-redux";
import { setConfigData, setLandingPageData } from "redux/slices/configData";
import Router from "next/router";
import SEO from "../src/components/seo";
import useGetLandingPage from "../src/api-manage/hooks/react-query/useGetLandingPage";
import { useGetConfigData } from "../src/api-manage/hooks/useGetConfigData";
import { RTL } from "components/rtl";
import { checkMaintenanceMode } from "../src/utils/serverSidePropsHelper";
import { setPrivateSsrCache } from "utils/ssrCache";
import { appendServerTiming } from "../src/utils/serverTiming.cjs";

const Root = (props) => {
  const { configData, landingPageData } = props;
  // SSR already fetched both documents in getServerSideProps — seed the
  // queries instead of refetching the same payloads on mount (config is
  // cached forever server-side; landing page is the uncached fan-out).
  const { data } = useGetLandingPage({ initialData: landingPageData });
  const dispatch = useDispatch();
  const { data: dataConfig } = useGetConfigData({ initialData: configData });
  useEffect(() => {
    dispatch(setLandingPageData(data));
    if (dataConfig) {
      if (dataConfig.length === 0) {
        Router.push("/404");
      } else {
        dispatch(setConfigData(dataConfig));
      }
    }
  }, [dataConfig, data]);
  let lanDirection = undefined;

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
      {data && (
        <LandingLayout configData={dataConfig} landingPageData={data}>
          <LandingPage configData={dataConfig} landingPageData={data} />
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

  const configHeaders = {
    "X-software-id": 33571750,
    "X-server": "server",
    "X-localization": language,
    origin: process.env.NEXT_CLIENT_HOST_URL,
  };
  const landingHeaders = {
    "X-software-id": 33571750,
    "X-server": "server",
    "X-localization": language,
    origin: process.env.NEXT_CLIENT_HOST_URL,
  };

  const metrics = {};
  const start = Date.now();
  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "");
  const landingAbort = new AbortController();
  const fetchContent = async (path, headers, metric, signal) => {
    const started = Date.now();
    try {
      const response = await fetch(`${baseUrl}${path}`, { method: "GET", headers, signal });
      const responseReceived = Date.now();
      metrics[`${metric}_fetch`] = responseReceived - started;
      try {
        return getApiContent(await response.json());
      } finally {
        metrics[`${metric}_body`] = Date.now() - responseReceived;
      }
    } finally {
      if (metrics[`${metric}_fetch`] === undefined) {
        metrics[`${metric}_fetch`] = Date.now() - started;
      }
    }
  };

  // Begin both requests and parse their bodies concurrently. Wrap the landing
  // promise immediately so an early rejection is handled even during a redirect.
  const configPromise = fetchContent("/api/v1/config", configHeaders, "config");
  const landingPromise = fetchContent(
    "/api/v1/react-landing-page", landingHeaders, "landing", landingAbort.signal,
  ).then((value) => ({ value }), (error) => ({ error }));

  try {
    const config = await configPromise;
    if (checkMaintenanceMode(config)) {
      landingAbort.abort();
      return { redirect: { destination: "/maintainance", permanent: false } };
    }

    const landing = await landingPromise;
    if ("error" in landing) throw landing.error;
    return { props: { configData: config, landingPageData: landing.value ?? null } };
  } catch (error) {
    landingAbort.abort();
    throw error;
  } finally {
    metrics.landing_ssr = Date.now() - start;
    appendServerTiming(res, metrics);
  }
};

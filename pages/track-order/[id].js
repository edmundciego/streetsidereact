import React, { useEffect } from "react";
import { useDispatch } from "react-redux";
import { setConfigData } from "redux/slices/configData";
import CssBaseline from "@mui/material/CssBaseline";
import MainLayout from "../../src/components/layout/MainLayout";
import { getServerSideProps } from "../index";
import TrackOrder from "../../src/components/track-order";
import { NoSsr } from "@mui/material";
import SEO from "../../src/components/seo";
import { getImageUrl } from "utils/CustomFunctions";

const index = ({ configData, landingPageData }) => {
  const dispatch = useDispatch();
  useEffect(() => {
    if (configData) {
      dispatch(setConfigData(configData));
    }
  }, [configData, dispatch]);

  return (
    <>
      <CssBaseline />
      <SEO
        title={configData ? `Track your order` : "Loading..."}
        image={`${getImageUrl(
          { value: configData?.logo_storage },
          "business_logo_url",
          configData
        )}/${configData?.fav_icon}`}
        businessName={configData?.business_name}
      />
      <MainLayout configData={configData} landingPageData={landingPageData}>
        <NoSsr>
          <TrackOrder configData={configData} />
        </NoSsr>
      </MainLayout>
    </>
  );
};

export default index;
export { getServerSideProps };

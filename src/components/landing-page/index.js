import { alpha, NoSsr, useMediaQuery, useTheme } from "@mui/material";
import dynamic from "next/dynamic";
import { useRouter } from "next/router";
import React, { useEffect, useState } from "react";
import { useGeolocated } from "react-geolocated";
import CookiesConsent from "../CookiesConsent";
import PushNotificationLayout from "../PushNotificationLayout";
import HeroSection from "./hero-section/HeroSection";
import CustomContainer from "components/container";
import Box from "@mui/material/Box";

const MapModal = dynamic(() => import("../Map/MapModal"));
// These sections are controlled by the landing-page response. Keep their
// code out of the initial route bundle when the tenant has disabled them.
const AvailableZoneSection = dynamic(() =>
  import("components/landing-page/AvailableZoneSection"),
);
const ComponentTwo = dynamic(() => import("./ComponentTwo"));
const DiscountBanner = dynamic(() => import("./DiscountBanner"));
const Registration = dynamic(() => import("./Registration"));
const Banners = dynamic(() => import("components/landing-page/Banners"));
const StatsSection = dynamic(() => import("./stats-section"));
const ClientSection = dynamic(() => import("./our-client/ClientSection"));
const DeliveryManAppDownload = dynamic(() =>
  import("./delivery-download-section"),
);
const RiderAppDownload = dynamic(() => import("./rider-download-section"));
const GallerySection = dynamic(() =>
  import("./gallery-section").then((module) => module.GallerySection),
);
const ImageTitleSection = dynamic(() => import("./ImageTitleSection"));
const FaqTabSection = dynamic(() => import("./FaqTabSection"));
const Testimonials = dynamic(() => import("./Testimonials"), {
  ssr: false,
});

const LandingPage = ({ configData, landingPageData }) => {
  // console.log({data})
  const [location, setLocation] = useState(undefined);
  const [open, setOpen] = useState(false);
  const theme = useTheme();
  const isSmall = useMediaQuery(theme.breakpoints.down("sm"));

  const { coords } = useGeolocated({
    positionOptions: {
      enableHighAccuracy: false,
    },
    userDecisionTimeout: 5000,
    isGeolocationEnabled: true,
  });
  useEffect(() => {
    setLocation(JSON.stringify(localStorage.getItem("location")));
  }, []);
  const handleClose = () => {
    setOpen(false)
  };
  const router = useRouter();
  const handleOrderNow = () => {
    if (location) {
      if (location === "null") {
        setOpen(true);
      } else {
        router.push("/home", undefined, { shallow: true });
      }
    } else {
      setOpen(true);
    }
  };
  let zoneid = null;
  if (typeof window !== "undefined") {
    zoneid = localStorage.getItem("zoneid");
  }
  const riderAppDownloadSection = landingPageData?.rider_app_download_section;
  const hasRiderAppDownloadSection =
    riderAppDownloadSection &&
    typeof riderAppDownloadSection === "object" &&
    Object.keys(riderAppDownloadSection).length > 0;


  return (
    <>
      <PushNotificationLayout>
        <HeroSection landingPageDataheroSection={landingPageData?.hero_section} />
        {landingPageData?.trust_section?.trust_section_status === 1 ? (
          <StatsSection trustSectionData={landingPageData?.trust_section} />
        ) : null}
        {landingPageData?.available_zone_section
          ?.available_zone_status === 1 &&
          landingPageData?.available_zone_section?.available_zone_list?.length > 0 ? (
          <AvailableZoneSection zoneSection={landingPageData?.available_zone_section} />
        ) : null}
        {Number(landingPageData?.promotional_banner_section?.promotion_banner_section_status) === 1 ? (
          <Box sx={{ background: theme => theme.palette.neutral[100] }}>
            <Banners promotionalBanner={landingPageData?.promotional_banner_section?.promotion_banners_full_url} isSmall={isSmall} />
          </Box>
        ) : null}
        {landingPageData?.user_app_download_section?.download_user_app_section_status === 1 ? (
          <Box sx={{ background: "linear-gradient(1.02deg, rgba(3, 157, 85, 0.1) -12.87%, rgba(3, 157, 85, 0.02) 99.13%)" }}>
            <ComponentTwo
              user_app_download_section={landingPageData?.user_app_download_section}
            />
          </Box>
        ) : null}
        <Box sx={{ background: theme => theme.palette.neutral[100], pb: "2rem" }}>
          <CustomContainer>
            {Number(landingPageData?.popular_client_section?.popular_client_section_status) === 1 && (
              <ClientSection popular_client_section={landingPageData?.popular_client_section} />
            )}

            {landingPageData?.seller_app_download_section?.download_seller_app_section_status === 1 ? (
              <Registration
                configData={configData}
                seller_app_download_section={landingPageData?.seller_app_download_section}
                isSmall={isSmall}
              />
            ) : null}

          </CustomContainer>
        </Box>
        {landingPageData?.deliveryman_app_download_section?.download_deliveryman_app_section_status === 1 ? (
          <Box >
            <CustomContainer>
              <DeliveryManAppDownload deliveryManApp={landingPageData?.deliveryman_app_download_section} />
            </CustomContainer>
          </Box>
        ) : null}
        {hasRiderAppDownloadSection &&
        Number(riderAppDownloadSection?.download_rider_app_section_status) === 1 ? (
          <Box>
            <CustomContainer>
              <RiderAppDownload riderApp={riderAppDownloadSection} />
            </CustomContainer>
          </Box>
        ) : null}
        <Box sx={{ background: theme => theme.palette.neutral[100] }}>
          {landingPageData?.banner_section?.banner_section_status ? (
            <DiscountBanner
              bannerImage={landingPageData?.banner_section?.banner_iamge_full_url}
              isSmall={isSmall}
            />
          ) : null}
          {landingPageData?.testimonial_section?.testimonial_section_status === 1 ? (
            <Testimonials handleOrderNow={handleOrderNow} testimonial_section={landingPageData?.testimonial_section} isSmall={isSmall} />
          ) : null}

        </Box>
        {landingPageData?.gallery_section ? (
          <Box sx={{ background: "linear-gradient(1.02deg, rgba(3, 157, 85, 0.1) -12.87%, rgba(3, 157, 85, 0.02) 99.13%)" }}>
            <GallerySection gallery_section={landingPageData?.gallery_section} />
          </Box>
        ) : null}
        {landingPageData?.highlight_section?.highlight_section_status === 1 ? (
          <CustomContainer>
            <ImageTitleSection highlight_section={landingPageData?.highlight_section} />
          </CustomContainer>
        ) : null}
        {landingPageData?.faq_section?.faq_section_status === 1 ? (
          <CustomContainer>
            <FaqTabSection faq_section={landingPageData?.faq_section} />
          </CustomContainer>
        ) : null}

        <Box sx={{
          mb: {
            xs: "0rem",
            md: "6rem"
          }
        }}></Box>
        {open && (
          <MapModal
            open={open}
            handleClose={handleClose}
            coords={coords}
            disableAutoFocus
          />
        )}
        <NoSsr>
          <CookiesConsent text={configData?.cookies_text} />
        </NoSsr>
      </PushNotificationLayout>
    </>
  );
};

export default LandingPage;

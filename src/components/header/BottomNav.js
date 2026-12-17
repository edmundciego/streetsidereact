import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Box,
  ButtonBase,
  NoSsr,
  Stack,
  Typography,
  useTheme,
} from "@mui/material";
import { useRouter } from "next/router";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { getCurrentModuleType } from "helper-functions/getCurrentModuleType";
import { toast } from "react-hot-toast";
import { getToken } from "helper-functions/getToken";
import NextImage from "components/NextImage";
import DeferredPanel from "components/common/DeferredPanel";
import { getOffersTarget } from "./offersNavigation.mjs";

import AuthModal from "components/auth/DeferredAuthModal";
const ProfileDrawer = dynamic(() => import("./ProfileDrawer"));

const NAV_ITEMS = [
  {
    key: "offers",
    label: "Offers",
    icon: "fi fi-rr-badge-percent",
    path: "/home/offers",
  },
  {
    key: "orders",
    label: "Orders",
    icon: "fi fi-rr-receipt",
    path: "/profile?page=my-orders",
    requireAuth: true,
  },
  {
    key: "favourite",
    label: "Favourite",
    icon: "fi fi-rr-heart",
    openWishlist: true,
    requireAuth: true,
  },
  {
    key: "profile",
    label: "Profile",
    icon: "fi fi-rr-user",
    openProfile: true,
  },
];

const BottomNav = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { profileInfo } = useSelector((state) => state.profileInfo);
  const { selectedModule } = useSelector((state) => state.utilsData);
  const currentModuleType =
    selectedModule?.module_type ?? getCurrentModuleType();
  const [profileOpen, setProfileOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [modalFor, setModalFor] = useState("sign-in");
  const [pendingKey, setPendingKey] = useState(null);

  useEffect(() => {
    const clearPending = () => setPendingKey(null);
    router.events.on("routeChangeComplete", clearPending);
    router.events.on("routeChangeError", clearPending);
    return () => {
      router.events.off("routeChangeComplete", clearPending);
      router.events.off("routeChangeError", clearPending);
    };
  }, [router.events]);

  const getTarget = (item) => {
    if (item.openProfile) return "/profile";
    if (item.key === "offers") {
      return getOffersTarget(
        router.query.module,
        selectedModule,
        currentModuleType
      );
    }
    if (item.openWishlist) {
      const moduleIdentifier = router.query.module;
      return (
        "/home/wishlist" +
        (moduleIdentifier
          ? `?module=${encodeURIComponent(String(moduleIdentifier))}`
          : "")
      );
    }
    return item.path;
  };

  const prefetch = (item) => {
    if ((item.requireAuth || item.openProfile) && !getToken()) return;
    const target = getTarget(item);
    if (target) void router.prefetch(target).catch(() => {});
  };

  const navigate = (item) => {
    const target = getTarget(item);
    if (!target || target === router.asPath) return;
    setPendingKey(item.key);
    void router.push(target).catch(() => {
      setPendingKey((current) => (current === item.key ? null : current));
    });
  };

  const isActive = (item) => {
    if (item.key === "offers") {
      return (
        router.asPath.split("?")[0].split("#")[0] ===
        getTarget(item).split("?")[0]
      );
    }
    if (item.openWishlist) {
      return router.pathname === "/home/wishlist";
    }
    if (item.openProfile) {
      const page = router.query?.page;
      return (
        router.pathname === "/profile" &&
        (!page || page === "profile-settings" || page === "addresses")
      );
    }
    if (!item.path) return false;
    const [pathname, search] = item.path.split("?");
    if (search) {
      const params = new URLSearchParams(search);
      return (
        router.pathname === pathname &&
        [...params.entries()].every(([k, v]) => router.query[k] === v)
      );
    }
    const currentPath = router.asPath.split("?")[0].split("#")[0];
    return currentPath === pathname || currentPath.startsWith(`${pathname}/`);
  };

  const handleClick = (item) => {
    if (item.openProfile) {
      if (getToken()) {
        navigate(item);
      } else {
        setProfileOpen(true);
      }
      return;
    }
    if (item.requireAuth && !getToken()) {
      toast.error(t("Please login"));
      setAuthOpen(true);
      return;
    }
    if (item.openWishlist) {
      navigate(item);
      return;
    }
    if (item.path) navigate(item);
  };

  return (
    <NoSsr>
      <Box
        component="nav"
        aria-label={t("Main navigation")}
        sx={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          width: "100%",
          height: "calc(65px + env(safe-area-inset-bottom, 0px))",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
          boxSizing: "border-box",
          backgroundColor: theme.palette.background.paper,
          boxShadow:
            "0px -1px 2px rgba(0,0,0,0.10), 0px -1px 2px rgba(0,0,0,0.05)",
          zIndex: 1082,
          display: "flex",
          "@media (min-width:1180.01px)": {
            display: "none",
          },
        }}
      >
        <Stack
          direction="row"
          alignItems="stretch"
          justifyContent="center"
          gap="12px"
          sx={{ flex: 1, width: "100%", px: 0 }}
        >
          {NAV_ITEMS.filter((item) =>
            item.key === "offers"
              ? !["ride-share", "rental", "parcel"].includes(currentModuleType)
              : true
          ).map((item) => {
            const active = pendingKey
              ? pendingKey === item.key
              : isActive(item);
            const color = active ? theme.palette.primary.main : "#757575";

            return (
              <Stack
                component={ButtonBase}
                type="button"
                key={item.key}
                aria-label={t(item.label)}
                aria-current={isActive(item) ? "page" : undefined}
                aria-busy={pendingKey === item.key || undefined}
                onClick={() => handleClick(item)}
                onPointerEnter={() => prefetch(item)}
                onFocus={() => prefetch(item)}
                onTouchStart={() => prefetch(item)}
                alignItems="center"
                justifyContent="flex-end"
                gap={"4px"}
                sx={{
                  flex: 1,
                  height: "60px",
                  pt: 0,
                  pb: "8px",
                  px: "8px",
                  cursor: "pointer",
                  userSelect: "none",
                  position: "relative",
                  borderRadius: 0,
                  "&.Mui-focusVisible": {
                    outline: `2px solid ${theme.palette.primary.main}`,
                    outlineOffset: "-2px",
                  },
                  "@media (prefers-reduced-motion: reduce)": {
                    "& .MuiTouchRipple-root": { display: "none" },
                    "& *": { transition: "none" },
                  },
                }}
              >
                {/* Active indicator — downward triangle */}
                <Box
                  sx={{
                    position: "absolute",
                    top: 0,
                    width: 0,
                    height: 0,
                    borderLeft: "12px solid transparent",
                    borderRight: "12px solid transparent",
                    borderTop: active
                      ? `6px solid ${theme.palette.primary.main}`
                      : "6px solid transparent",
                    transition: "border-top-color 0.2s ease",
                  }}
                />
                {item.key === "profile" && profileInfo?.image_full_url ? (
                  <Box
                    sx={{
                      width: 20,
                      height: 20,
                      borderRadius: "9999px",
                      overflow: "hidden",
                      outline: active
                        ? `2px solid ${theme.palette.primary.main}`
                        : "none",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <NextImage
                      src={profileInfo.image_full_url}
                      alt=""
                      width={20}
                      height={20}
                      objectFit="cover"
                    />
                  </Box>
                ) : (
                  <Box
                    sx={{
                      width: 20,
                      height: 20,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <i
                      className={item.icon}
                      style={{
                        fontSize: "20px",
                        lineHeight: 1,
                        display: "flex",
                        color,
                      }}
                    />
                  </Box>
                )}
                <Typography
                  sx={{
                    fontSize: "12px",
                    fontWeight: active ? 600 : 400,
                    lineHeight: 1.2,
                    letterSpacing: active ? "-0.24px" : "-0.36px",
                    color,
                    whiteSpace: "nowrap",
                    textAlign: "center",
                  }}
                >
                  {t(item.label)}
                </Typography>
              </Stack>
            );
          })}
        </Stack>
      </Box>

      <DeferredPanel open={profileOpen}>
        <ProfileDrawer
          open={profileOpen}
          onClose={() => setProfileOpen(false)}
          onSignInClick={() => setAuthOpen(true)}
        />
      </DeferredPanel>

      {authOpen && (
        <AuthModal
          open={authOpen}
          handleClose={() => {
            setAuthOpen(false);
            setModalFor("sign-in");
          }}
          modalFor={modalFor}
          setModalFor={setModalFor}
        />
      )}
    </NoSsr>
  );
};

export default React.memo(BottomNav);

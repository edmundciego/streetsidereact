import { createContext, useContext, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { useSelector } from "react-redux";

const EMPTY_PUSHER_CONTEXT = {
  channel: null,
  isConnected: false,
  chatListChannel: null,
};

export const PusherContext = createContext(EMPTY_PUSHER_CONTEXT);
export const PusherStateContext = createContext(() => {});

export const PusherProvider = ({ children }) => {
  const userId = useSelector((state) => state.profileInfo?.profileInfo?.id);
  const [AuthenticatedConnection, setAuthenticatedConnection] = useState(null);
  const [pusherState, setPusherState] = useState({
    userId: null,
    value: EMPTY_PUSHER_CONTEXT,
  });

  useEffect(() => {
    if (!userId || AuthenticatedConnection) return;

    let cancelled = false;
    import("./AuthenticatedPusherConnection")
      .then(({ default: Connection }) => {
        if (!cancelled) setAuthenticatedConnection(() => Connection);
      })
      .catch(() => {
        // Keep browsing available if the optional notification chunk fails.
      });

    return () => {
      cancelled = true;
    };
  }, [userId, AuthenticatedConnection]);

  return (
    <PusherContext.Provider
      value={
        userId && pusherState.userId === userId
          ? pusherState.value
          : EMPTY_PUSHER_CONTEXT
      }
    >
      <PusherStateContext.Provider value={setPusherState}>
        {userId && AuthenticatedConnection ? (
          <AuthenticatedConnection key={userId} />
        ) : null}
        {children}
      </PusherStateContext.Provider>
    </PusherContext.Provider>
  );
};

PusherProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const usePusherChannel = () => useContext(PusherContext);

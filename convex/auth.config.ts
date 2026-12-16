const authConfig = {
  providers: [
    {
      // eslint-disable-next-line @convex-dev/no-process-env -- auth config is evaluated before `env` is available
      domain: process.env.CONVEX_SITE_URL,
      applicationID: "convex",
    },
  ],
};

export default authConfig;

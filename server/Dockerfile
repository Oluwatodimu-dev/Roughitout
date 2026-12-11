FROM node:22-alpine
RUN apk add --no-cache tini && mkdir -p /data && chown node:node /data
WORKDIR /app
COPY --chown=node:node server.js issue-license.js package.json ./
ENV NODE_ENV=production DATA_DIR=/data PORT=8787
USER node
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8787)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# tini forwards SIGTERM so the server can finish in-flight AI calls before it stops.
# Hardening: docker run --read-only --tmpfs /tmp -v roughitout-data:/data ...
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "server.js"]

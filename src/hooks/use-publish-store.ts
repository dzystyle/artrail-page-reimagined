import { useCallback, useEffect, useState } from "react";
import { get, set } from "idb-keyval";
import { toast } from "sonner";
import { PUBLISH_STORE_KEY, initialPublishStore, loadPublishStore, type PublishResult, type PublishStore } from "@/lib/game-publish";

const CHANGE_EVENT = "artrail-publish-change";
export type ApplyPublish = (result: PublishResult, done?: string) => boolean;

/** The device-local publishing store, kept in step between the publish dialog, the sidebar badge and the listing page. */
export function usePublishStore(): { store: PublishStore | null; apply: ApplyPublish } {
  const [store, setStore] = useState<PublishStore | null>(null);

  useEffect(() => {
    let live = true;
    const read = () => {
      Promise.resolve().then(() => get(PUBLISH_STORE_KEY))
        .then(saved => { if (live) setStore(loadPublishStore(saved)); })
        .catch(() => { if (live) setStore(current => current ?? initialPublishStore()); });
    };
    read();
    window.addEventListener(CHANGE_EVENT, read);
    return () => { live = false; window.removeEventListener(CHANGE_EVENT, read); };
  }, []);

  const apply = useCallback<ApplyPublish>((result, done) => {
    if ("error" in result) { toast.error(result.error); return false; }
    setStore(result.store);
    Promise.resolve().then(() => set(PUBLISH_STORE_KEY, result.store))
      .then(() => window.dispatchEvent(new Event(CHANGE_EVENT)))
      .catch(() => toast.error("保存到本机失败，刷新后可能丢失"));
    if (done) toast.success(done);
    return true;
  }, []);

  return { store, apply };
}

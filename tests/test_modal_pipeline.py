"""Local orchestration regressions; no Modal calls, model downloads or GPU use."""

import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

MODAL_SOURCE = Path(__file__).resolve().parents[1] / "scripts/image-pipeline/modal"
sys.path.insert(0, str(MODAL_SOURCE))

import modal_app as pipeline


class ModalPipelineTests(unittest.TestCase):
    def items(self, count):
        return [{"id": str(index)} for index in range(count)]

    def test_empty_list_does_not_start_gpu(self):
        with patch.object(pipeline, "process_batch") as worker:
            result = pipeline.run_list.local([])
        worker.spawn.assert_not_called()
        self.assertEqual(result["results"], [])

    def test_chunks_are_prefetched_and_each_wait_is_bounded(self):
        items = self.items(pipeline.SERVER_CHUNK + 1)
        first, second = Mock(), Mock()
        second.get.return_value = {"results": items[-1:]}
        with patch.object(pipeline, "process_batch") as worker:
            worker.spawn.side_effect = [first, second]
            def first_result(**kwargs):
                self.assertEqual(worker.spawn.call_count, 2)
                return {"results": items[:-1]}

            first.get.side_effect = first_result
            result = pipeline.run_list.local(items)
        self.assertEqual(result["results"], items)
        self.assertGreater(first.get.call_args.kwargs["timeout"], 0)
        self.assertGreater(second.get.call_args.kwargs["timeout"], 0)
        self.assertGreater(first.get.call_args.kwargs["timeout"], second.get.call_args.kwargs["timeout"])
        first.cancel.assert_not_called()
        second.cancel.assert_not_called()

    def test_timeout_cancels_current_and_prefetched_work(self):
        items = self.items(pipeline.SERVER_CHUNK * 2 + 1)
        first, second = Mock(), Mock()
        first.get.side_effect = TimeoutError("GPU unavailable")
        with patch.object(pipeline, "process_batch") as worker:
            worker.spawn.side_effect = [first, second]
            result = pipeline.run_list.local(items)
        self.assertEqual(worker.spawn.call_count, 2)
        first.cancel.assert_called_once_with()
        second.cancel.assert_called_once_with()
        self.assertTrue(result["truncated"])
        self.assertEqual([row["id"] for row in result["results"]], [item["id"] for item in items])
        self.assertTrue(all(not row["ok"] for row in result["results"]))
        self.assertIn("TimeoutError", result["results"][0]["error"])

    def test_failed_prefetch_cancels_the_already_submitted_chunk(self):
        items = self.items(pipeline.SERVER_CHUNK + 1)
        first = Mock()
        with patch.object(pipeline, "process_batch") as worker:
            worker.spawn.side_effect = [first, RuntimeError("submission failed")]
            result = pipeline.run_list.local(items)
        first.cancel.assert_called_once_with()
        self.assertEqual(len(result["results"]), len(items))
        self.assertTrue(all(not row["ok"] for row in result["results"]))

    def test_cancellation_failure_does_not_leave_prefetched_work(self):
        items = self.items(pipeline.SERVER_CHUNK + 1)
        first, second = Mock(), Mock()
        first.get.side_effect = TimeoutError("GPU unavailable")
        first.cancel.side_effect = RuntimeError("cancel failed")
        with patch.object(pipeline, "process_batch") as worker:
            worker.spawn.side_effect = [first, second]
            result = pipeline.run_list.local(items)
        second.cancel.assert_called_once_with()
        self.assertEqual(len(result["results"]), len(items))

    def test_later_failure_preserves_finished_chunk(self):
        items = self.items(pipeline.SERVER_CHUNK + 1)
        first, second = Mock(), Mock()
        completed = [{**item, "ok": True} for item in items[:-1]]
        first.get.return_value = {"results": completed}
        second.get.side_effect = RuntimeError("worker failed")
        with patch.object(pipeline, "process_batch") as worker:
            worker.spawn.side_effect = [first, second]
            result = pipeline.run_list.local(items)
        self.assertEqual(result["results"][:-1], completed)
        self.assertFalse(result["results"][-1]["ok"])
        first.cancel.assert_not_called()
        second.cancel.assert_called_once_with()

    def test_model_loading_is_guarded_by_the_watchdog(self):
        with patch.object(pipeline.threading, "Timer") as timer, \
                patch.object(pipeline, "_ensure_models") as load:
            def fail_loading():
                timer.return_value.start.assert_called_once_with()
                raise RuntimeError("model load failed")

            load.side_effect = fail_loading
            with self.assertRaisesRegex(RuntimeError, "model load failed"):
                pipeline.process_batch.local([])
        timer.return_value.cancel.assert_called_once_with()


if __name__ == "__main__":
    unittest.main()

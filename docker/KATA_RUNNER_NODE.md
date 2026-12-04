# Kata runner node (microVM sandboxes)

A Kata runner node runs every project sandbox in its own lightweight virtual machine, with its own kernel. It is the
isolation a hosted, multi-customer deployment (`NPATI_DEPLOYMENT_TYPE=npati_hosted`) requires. Self-hosted installations
do not need it; they keep the shared runtime or the Docker runner.

The node runs the same `sandbox-runner` service as the Docker runner. With `NPATI_SANDBOX_DRIVER=kata` it creates project
containers with a microVM OCI runtime, keeps each workspace on a Docker volume, refuses host-folder mounts, and runs
Browser QA in a microVM too. The egress proxy stays an ordinary container: it is NPATI's own code and holds no customer
code.

## Host requirements

- Linux with KVM: `/dev/kvm` must exist. Bare metal, or a cloud instance with nested virtualization enabled.
- Docker Engine 23 or later (it starts containerd shim v2 runtimes by name).
- Kata Containers 3 with Cloud Hypervisor (recommended) or QEMU. Firecracker needs the devmapper snapshotter, which
  Docker's default storage does not provide.
- A dedicated host: the runner needs the Docker socket, so the host runs nothing else.

## Register the runtime with Docker

Install Kata Containers from its release packages, then add the shim to `/etc/docker/daemon.json`:

```json
{
  "runtimes": {
    "io.containerd.kata.v2": { "runtimeType": "io.containerd.kata.v2" }
  }
}
```

Restart Docker and check that it lists the runtime:

```sh
docker info --format '{{json .Runtimes}}'
docker run --rm --runtime io.containerd.kata.v2 alpine uname -r   # prints the guest kernel, not the host's
```

## Runner settings

```env
NPATI_SANDBOX_DRIVER=kata
# Optional; this is the default for the kata driver.
NPATI_SANDBOX_OCI_RUNTIME=io.containerd.kata.v2
NPATI_SANDBOX_RUNNER_MODE=remote
NPATI_SANDBOX_RUNNER_ISOLATED_HOST=true
NPATI_PROJECT_RUNTIME_MODE=isolated
NPATI_SANDBOX_RUNNER_SECRET=<64 random hex characters, unique to this node>
NPATI_SANDBOX_IMAGE=<registry>/npati-sandbox-node@sha256:<digest>
NPATI_SANDBOX_EGRESS_IMAGE=<registry>/npati-sandbox-egress@sha256:<digest>
# Size each microVM for builds: Next.js and Vite builds need 2 to 4 GB.
NPATI_SANDBOX_CPU=2
NPATI_SANDBOX_MEMORY_MB=4096
```

The runner's readiness (`/v1/readiness`) reports `driver: "kata"` and `microvm_runtime_ready`; it is not ready while
Docker does not know the runtime.

## Connect the node to the API

On `agent-api` and `company-worker`, list the nodes and give each its own secret variable:

```env
NPATI_DEPLOYMENT_TYPE=npati_hosted
NPATI_PROJECT_RUNTIME_MODE=isolated
NPATI_SANDBOX_NODES=[{"id":"kvm-1","url":"https://kvm-1.internal:7865","driver":"kata","capacity":40,"secretEnv":"NPATI_RUNNER_KVM1_SECRET"}]
NPATI_RUNNER_KVM1_SECRET=<the same value as that node's NPATI_SANDBOX_RUNNER_SECRET>
NPATI_SANDBOX_MAX_PER_COMPANY=5
```

The Sandbox Manager places each new sandbox on the least loaded node with room, records the placement in PostgreSQL,
and checks that every node reports the driver it was configured with. A hosted deployment accepts only `kata` and
`firecracker` nodes.

## Known limits

- **Workspace size.** A Docker volume has no size limit of its own. Put `/var/lib/docker/volumes` on XFS with project
  quotas, or a dedicated disk, until per-sandbox disk limits land (audit stage 1 and 4).
- **Capacity.** Memory decides how many microVMs fit on a node: each one holds its configured memory plus the guest's
  overhead. Measure a node before setting `capacity`.
- **Shared caches.** The shared runtime's hard-linked package caches do not cross a VM boundary; the first install in a
  new sandbox downloads its packages through the egress proxy.

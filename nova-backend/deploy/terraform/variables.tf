variable "hcloud_token" {
  type        = string
  sensitive   = true
  description = "Hetzner Cloud API token"
}

variable "ssh_public_key_path" {
  type        = string
  default     = "~/.ssh/id_ed25519.pub"
  description = "Path to SSH public key for server access"
}

variable "location" {
  type        = string
  default     = "fsn1"
  description = "Hetzner datacenter location (fsn1, nbg1, hel1)"
}

variable "scylladb_count" {
  type        = number
  default     = 3
  description = "Number of ScyllaDB nodes"
}

variable "scylladb_server_type" {
  type        = string
  default     = "cx41"
  description = "Hetzner server type for ScyllaDB (4 vCPU, 16GB RAM)"
}

variable "nats_count" {
  type        = number
  default     = 3
  description = "Number of NATS JetStream nodes"
}

variable "nats_server_type" {
  type        = string
  default     = "cx21"
  description = "Hetzner server type for NATS (2 vCPU, 4GB RAM)"
}

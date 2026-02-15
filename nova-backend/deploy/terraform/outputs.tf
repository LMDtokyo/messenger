output "scylladb_private_ips" {
  value       = [for s in hcloud_server.scylladb : s.network[*].ip]
  description = "Private IPs of ScyllaDB nodes"
}

output "scylladb_hosts" {
  value       = join(",", [for s in hcloud_server.scylladb : "${s.network[0].ip}:9042"])
  description = "SCYLLA_HOSTS connection string"
}

output "nats_private_ips" {
  value       = [for s in hcloud_server.nats : s.network[*].ip]
  description = "Private IPs of NATS nodes"
}

output "nats_url" {
  value       = "nats://${hcloud_server.nats[0].network[0].ip}:4222"
  description = "NATS_URL connection string (primary node)"
}

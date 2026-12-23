export const serverSdks = [
  {
    key: "javascript",
    label: "JavaScript",
    packageName: "@sumup/sdk",
    description: "npm package with TypeScript types and ES module support",
  },
  {
    key: "go",
    label: "Go",
    packageName: "github.com/sumup/sumup-go",
    description: "Go module with context-aware clients and docs on pkg.go.dev",
  },
  {
    key: "python",
    label: "Python",
    packageName: "sumup-py",
    description: "Synchronous and asynchronous clients built on httpx",
  },
  {
    key: "java",
    label: "Java",
    packageName: "com.sumup:sumup-sdk",
    description: "Java 17+ SDK available on Maven Central",
  },
  {
    key: "php",
    label: "PHP",
    packageName: "sumup/sumup-php",
    description: "Composer package with clients for SumUp APIs",
  },
  {
    key: "rust",
    label: "Rust",
    packageName: "sumup",
    description: "Crate published on crates.io with docs on docs.rs",
  },
  {
    key: "ruby",
    label: "Ruby",
    packageName: "sumup",
    description:
      "Ruby gem with keyword arguments, response models, and RBS signatures",
  },
  {
    key: "dotnet",
    label: ".NET",
    packageName: "SumUp",
    description: "NuGet package for supported .NET releases",
  },
].map((sdk) => ({ ...sdk, href: `/tools/sdks/${sdk.key}/` }));

import { SiteImage } from "@/components/frontend/site-image";
import { asset } from "@/lib/site";

export default function AdvancedInnovationLabPage() {
  return (
    <>
      <section
        className="banner__inner-page bg-image pt-50 pb-50 bg-image"
        style={{ backgroundImage: `url(${asset("assets/frontend/images/banner/banner-inner-page.jpg")})` }}
      >
        <div className="container banner">
          <div className="breadcrumb-list wow fadeInUp" data-wow-delay="200ms" data-wow-duration="1500ms">
            <h6 className="text-white normal">What We Do</h6>
          </div>
          <h2 className="wow fadeInUp" data-wow-delay="00ms" data-wow-duration="1500ms">
            Advanced Innovation <span>Lab</span>
          </h2>
        </div>
      </section>

      <section className="about-area pt-30 pb-30">
        <div className="container">
          <div className="row g-2">
            <div className="col-lg-12 text-center">
              <div className="section-header mb-20">
                <h2
                  className="wow fadeInUp"
                  data-wow-delay="00ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "0ms",
                    animationName: "fadeInUp",
                  }}
                >
                  Empowering students with IoT, AI and automation tools to innovate, build, and solve real-world problems.
                </h2>
              </div>
            </div>
            <div className="col-lg-12">
              <div className="section-header text-center mb-20">
                <p
                  className="wow fadeInUp text-black pr-30 pr-sm-0 mt-3"
                  data-wow-delay="400ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "400ms",
                    animationName: "fadeInUp",
                  }}
                >
                  The Advanced Innovation Lab by BCTLabs is designed for students ready to go beyond basic STEM. Equipped with AI, IoT,
                  automation kits, and advanced electronics, the lab fosters deep tech exploration and real-world problem-solving. It encourages innovation, design thinking, and project-based learning, preparing students for future careers in emerging technologies.
                </p>
                <div className="btn-two d-none d-lg-inline-block mt-60">
                  <a href="#" className="btn-inner" data-bs-toggle="modal" data-bs-target="#consultModal">
                    <span className="btn-text">Consult Now</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="row">
              <div className="col-lg-6 wow fadeInLeft" data-wow-delay="200ms" data-wow-duration="1500ms">
                <SiteImage targetWidth={828} src={asset("assets/frontend/images/what_we_do/advance_innovation/10.JPG")} width="100%" height="100%" alt="image" />
              </div>

              <div className="col-lg-6 wow fadeInLeft" data-wow-delay="200ms" data-wow-duration="1500ms">
                <SiteImage targetWidth={828} src={asset("assets/frontend/images/what_we_do/advance_innovation/18.JPG")} width="100%" height="100%" alt="image" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="about-area pt-30 pb-30">
        <div className="container">
          <div className="row g-2">
            <div className="col-lg-12 text-center">
              <div className="section-header mb-20">
                <h2
                  className="wow fadeInUp"
                  data-wow-delay="00ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "0ms",
                    animationName: "fadeInUp",
                  }}
                >
                  Summary
                </h2>
              </div>
            </div>
            <div className="col-lg-12">
              <div className="section-header text-center mb-20">
                <p
                  className="wow fadeInUp text-black pr-30 pr-sm-0 mt-3"
                  data-wow-delay="400ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "400ms",
                    animationName: "fadeInUp",
                  }}
                >
                  The Advanced Innovation Lab by BCTLabs is a next-level learning environment tailored for students who are eager to move beyond
                  foundational STEM concepts and dive into cutting-edge technologies. This state-of-the-art lab is equipped with advanced tools and kits, including
                  Artificial Intelligence (AI) platforms, Internet of Things (IoT) devices, automation systems, and sophisticated electronics components. It offers a unique
                  space where students can engage in deeper technical exploration and tackle real-world challenges through hands-on experimentation.
                </p>
              </div>
            </div>
            <div className="row">
              <div className="col-lg-4 wow fadeInLeft" data-wow-delay="200ms" data-wow-duration="1500ms">
                <SiteImage targetWidth={828} src={asset("assets/frontend/images/what_we_do/advance_innovation/5.JPG")} width="100%" height="100%" alt="image" />
              </div>

              <div className="col-lg-4 wow fadeInLeft" data-wow-delay="200ms" data-wow-duration="1500ms">
                <SiteImage targetWidth={828} src={asset("assets/frontend/images/what_we_do/advance_innovation/9.JPG")} width="100%" height="100%" alt="image" />
              </div>
              <div className="col-lg-4 wow fadeInLeft" data-wow-delay="200ms" data-wow-duration="1500ms">
                <SiteImage targetWidth={828} src={asset("assets/frontend/images/what_we_do/advance_innovation/2.JPG")} width="100%" height="100%" alt="image" />
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="about-area pt-30 pb-30">
        <div className="container">
          <div className="row g-2">
            <div className="col-lg-12 text-center">
              <div className="section-header mb-20">
                <h2
                  className="wow fadeInUp"
                  data-wow-delay="00ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "0ms",
                    animationName: "fadeInUp",
                  }}
                >
                  Program Highlights
                </h2>
              </div>
            </div>

            <div className="col-lg-4">
              <div className=" mb-20 card mvision p-4 text-center">
                <h4
                  className="wow fadeInUp"
                  data-wow-delay="200ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "200ms",
                    animationName: "fadeInUp",
                  }}
                >
                  Advanced Tech Integration
                </h4>

                <p
                  className="wow fadeInUp mt-2"
                  data-wow-delay="400ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "400ms",
                    animationName: "fadeInUp",
                  }}
                >
                  <small>
                    Students work hands-on with AI kits, IoT systems, automation tools, and advanced electronics, gaining exposure to cutting-edge technologies beyond
                    basic STEM.
                  </small>
                </p>
              </div>
            </div>
            <div className="col-lg-4">
              <div className=" mb-20 card mvision p-4 text-center">
                <h4
                  className="wow fadeInUp"
                  data-wow-delay="200ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "200ms",
                    animationName: "fadeInUp",
                  }}
                >
                  Future-Focused Curriculum
                </h4>

                <p
                  className="wow fadeInUp mt-2"
                  data-wow-delay="400ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "400ms",
                    animationName: "fadeInUp",
                  }}
                >
                  <small>The lab curriculum is designed to align with emerging tech trends, integrating real-world applications with academic learning across multiple disciplines.</small>
                </p>
              </div>
            </div>
            <div className="col-lg-4">
              <div className=" mb-20 card mvision p-4 text-center">
                <h4
                  className="wow fadeInUp"
                  data-wow-delay="200ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "200ms",
                    animationName: "fadeInUp",
                  }}
                >
                  Globally Aligned Standards
                </h4>

                <p
                  className="wow fadeInUp mt-2"
                  data-wow-delay="400ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "400ms",
                    animationName: "fadeInUp",
                  }}
                >
                  <small>
                    Our program follows internationally recognized frameworks in advanced STEM and deep tech education, ensuring relevance and high-quality
                    outcomes.
                  </small>
                </p>
              </div>
            </div>
            <div className="col-lg-4">
              <div className=" mb-20 card mvision p-4 text-center">
                <h4
                  className="wow fadeInUp"
                  data-wow-delay="200ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "200ms",
                    animationName: "fadeInUp",
                  }}
                >
                  Innovation Challenges &amp; Tech Fairs
                </h4>

                <p
                  className="wow fadeInUp mt-2"
                  data-wow-delay="400ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "400ms",
                    animationName: "fadeInUp",
                  }}
                >
                  <small>Students showcase their skills through hackathons, prototype exhibitions, and national-level innovation competitions, building confidence and visibility.</small>
                </p>
              </div>
            </div>
            <div className="col-lg-4">
              <div className=" mb-20 card mvision p-4 text-center">
                <h4
                  className="wow fadeInUp"
                  data-wow-delay="200ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "200ms",
                    animationName: "fadeInUp",
                  }}
                >
                  Career-Ready Skill Building
                </h4>

                <p
                  className="wow fadeInUp mt-2"
                  data-wow-delay="400ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "400ms",
                    animationName: "fadeInUp",
                  }}
                >
                  <small>From critical thinking to project management, students develop key 21st-century skills essential for success in future technology-driven careers.</small>
                </p>
              </div>
            </div>
            <div className="col-lg-4">
              <div className=" mb-20 card mvision p-4 text-center">
                <h4
                  className="wow fadeInUp"
                  data-wow-delay="200ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "200ms",
                    animationName: "fadeInUp",
                  }}
                >
                  Deep Conceptual Mastery
                </h4>

                <p
                  className="wow fadeInUp mt-2"
                  data-wow-delay="400ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "400ms",
                    animationName: "fadeInUp",
                  }}
                >
                  <small>
                    Through complex, hands-on projects and problem-solving exercises, students deepen their understanding of AI, automation, electronics, and system
                    design.
                  </small>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="counter-area bg-white  pt-20 pb-20 sub-bg">
        {/* Brand area start here */}
        <div className="brand-area wow fadeInDown" data-wow-delay="200ms" data-wow-duration="1500ms">
          <div className="container">
            <div className="row">
              <div className="col-lg-12 col-md-12">
                <div className="d-flex  gap-5  align-items-center justify-content-center">
                  <div className="btn-two d-lg-inline-block">
                    <a href="#" className="btn-inner">
                      <span className="btn-text">Download Brochure</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

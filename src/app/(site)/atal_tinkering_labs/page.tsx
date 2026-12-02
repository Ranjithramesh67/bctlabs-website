import { SiteImage } from "@/components/frontend/site-image";
import { asset } from "@/lib/site";

export default function AtalTinkeringLabsPage() {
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
            ATAL Tinkering <span>Lab</span>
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
                  Limitless Innovation
                </h2>

                <h3 className="mt-4">Experience the rewards of ATAL Tinkering Lab</h3>
              </div>
            </div>
            <div className="col-lg-12">
              <div className="section-header text-center mb-20">
                <p
                  className="wow fadeInUp text-black pr-30 pr-sm-0 mt-2"
                  data-wow-delay="400ms"
                  data-wow-duration="1500ms"
                  style={{
                    visibility: "visible",
                    animationDuration: "1500ms",
                    animationDelay: "400ms",
                    animationName: "fadeInUp",
                  }}
                >
                  Empowering students with innovation-driven learning through NITI Aayog’s ATL initiative. We help schools establish fully-equipped ATL labs, integrating robotics, electronics, and AI to foster creativity, critical thinking, and problem-solving from an early age.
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
                <SiteImage targetWidth={828} src={asset("assets/frontend/images/what_we_do/atal_tinkering_labs_1.jpg")} width="100%" alt="image" />
              </div>

              <div className="col-lg-6 wow fadeInLeft" data-wow-delay="200ms" data-wow-duration="1500ms">
                <SiteImage targetWidth={828} src={asset("assets/frontend/images/what_we_do/atal_tinkering_labs_2.jpg")} width="100%" alt="image" />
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
                  BCTLABS STEM Academy supports schools in establishing Atal Tinkering Labs (ATL) under NITI Aayog’s flagship initiative. We
                  provide end-to-end solutions including lab infrastructure, ATL-compliant equipment, training, and curriculum support. Our aim is to cultivate a culture of
                  innovation, critical thinking, and problem-solving among students through hands-on learning in robotics, electronics, 3D printing, and AI. By aligning with
                  the ATL vision, we enable schools to become centers of 21st-century learning and innovation.
                </p>
              </div>
            </div>
            <div className="row">
              <div className="col-lg-4 wow fadeInLeft" data-wow-delay="200ms" data-wow-duration="1500ms">
                <SiteImage targetWidth={828} src={asset("assets/frontend/images/what_we_do/atal_tinkering_labs_sub_1.JPG")} width="100%" alt="image" />
              </div>

              <div className="col-lg-4 wow fadeInLeft" data-wow-delay="200ms" data-wow-duration="1500ms">
                <SiteImage targetWidth={828} src={asset("assets/frontend/images/what_we_do/atal_tinkering_labs_sub_2.JPG")} width="100%" alt="image" />
              </div>
              <div className="col-lg-4 wow fadeInLeft" data-wow-delay="200ms" data-wow-duration="1500ms">
                <SiteImage targetWidth={828} src={asset("assets/frontend/images/what_we_do/atal_tinkering_labs_sub_3.JPG")} width="100%" alt="image" />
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
                  Complete ATL Setup Support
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
                    We handle everything from lab layout planning and equipment sourcing to installation and compliance—giving your school a fully operational ATL with
                    ease.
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
                  Future-Ready Skill Development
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
                    We equip students with essential 21st-century skills like coding, robotics, and creative problem-solving—preparing them for future academic and career
                    success.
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
                  Expert Teacher Training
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
                  <small>Our experienced trainers upskill your school’s faculty with practical workshops and ongoing guidance to ensure confident ATL facilitation.</small>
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
                  ATL-Aligned Curriculum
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
                  <small>We provide ready-to-use, hands-on learning modules that meet ATL guidelines and encourage student-driven innovation through real-world projects.</small>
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
                  Innovation &amp; Design Thinking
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
                  <small>Students gain exposure to robotics, AI, electronics, and 3D printing—developing critical thinking, creativity, and entrepreneurial skills.</small>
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
                  Continuous Mentorship &amp; Support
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
                  <small>We offer year-round mentorship, troubleshooting, and enhancement support to maximize your ATL&apos;s long-term impact and engagement.</small>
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
